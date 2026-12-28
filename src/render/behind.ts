// The hero behind somebody big (BACKLOG 185, docs/PILLARS.md 状态提示, docs/ART.md 主角在大个子身后): once the last big enemy standing
// in front of them is drawn, the hero is drawn once more on top: the body see-through (data/view.json `behind.alpha`) and
// only on the pixels those enemies' pictures cover, so nothing changes where they are in plain sight; the status outline in
// full. Only the picture: depth, hit boxes and the camera know nothing of it.
import { noData, type MonKind } from '../logic/consts';
import { W } from '../logic/state';
import type { Hero, Mon } from '../logic/types';
import { BOSS_FRAME, HERO_FRAME, stampPicture } from './figure';
import { drawTo, frameCtx, g, setTint } from './gfx';
import { drawHero } from './heroSprite';
import { drawOutline } from './outline';

/** Further apart than half a boss's picture and half the hero's along the floor, they cannot meet. */
const FAR = BOSS_FRAME.ox + HERO_FRAME.ox;
type Thing = object & { x: number; y: number };
/** By kind, never by the height drawn: a walking monster bobs up and down past any line. */
const isBig = (o: Thing): o is Mon => 'kind' in o && (o.kind === 'boss' || W.D.view.behind.kinds.includes(o.kind as string));

/** A small one this near covers part of them (px, across and down the floor). */
const BY = 22, UNDER = 34;
/** Of `list` (in drawing order), the big enemies drawn after `h` and near enough to cover them, in that order; a pack of small ones as well (BACKLOG 273: only white hair was left of the hero). */
export function inFront(list: readonly Thing[], h: Hero | null): Mon[] {
  const from = h ? list.indexOf(h as Thing) : -1;
  if (from < 0) return []; const after = list.slice(from + 1), small = (o: Thing): o is Mon => 'kind' in o && o.kind !== 'hero' && !noData(o.kind as MonKind) && !isBig(o) && Math.abs(o.x - h!.x) < BY && o.y - h!.y < UNDER, pack = after.filter(small).length >= W.D.view.behind.many;
  return after.filter((o): o is Mon => (isBig(o) && Math.abs(o.x - h!.x) < FAR) || (pack && small(o)));
}

/** Both only as big as the hero's own picture, 2 px to spare. */
const { w: FW, h: FH } = HERO_FRAME, BW = FW + 4, BH = FH + 4;
const canvas = (smooth: boolean): CanvasRenderingContext2D => { const c = document.createElement('canvas'); c.width = BW; c.height = BH; return frameCtx(c, smooth); };
const body = canvas(true), cover = canvas(false); // 你的影子 is drawn three times its size
/** The hero again at (sx, sy), over the big ones just drawn. */
export function drawBehind(h: Hero, sx: number, sy: number, bigs: readonly Mon[]): void {
  const x = sx - HERO_FRAME.ox - 2, y = sy - HERO_FRAME.oy - 2, now = g.getTransform();
  for (const c of [body, cover]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, BW, BH); }
  let any = false; for (const e of bigs) any = stampPicture(e, cover, x + now.e, y + now.f) || any; if (!any) return;
  drawTo(body, () => { setTint(h.flash > 0.06 ? '#ffffff' : null); drawHero(h, sx - x, sy - y, undefined, undefined, true); setTint(null); });
  body.globalCompositeOperation = 'destination-in'; body.drawImage(cover.canvas, 0, 0);
  drawOutline(h, sx, sy, (a, b) => drawHero(h, a, b));
  const a = g.globalAlpha; g.globalAlpha = W.D.view.behind.alpha; g.drawImage(body.canvas, x, y); g.globalAlpha = a;
}
