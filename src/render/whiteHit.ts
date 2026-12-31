// The white itself laid over whoever is struck (BACKLOG 273); how white: render/white.ts.
import { VH, VW } from '../logic/consts';
import { drawTo, frameCtx, g } from './gfx';
export { WHITE, whiteOf } from './white';

const sheet = frameCtx(Object.assign(document.createElement('canvas'), { width: VW, height: VH }), false);
/** Lays what `paint` draws (all white, a boss's weak spot in its own gold) over the picture as one piece, `k` solid: one made of many blocks is no whiter where they overlap. */
export function washed(k: number, paint: () => void): void {
  sheet.setTransform(1, 0, 0, 1, 0, 0); sheet.globalAlpha = 1; sheet.clearRect(0, 0, VW, VH); sheet.setTransform(g.getTransform()); drawTo(sheet, paint);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = k; g.drawImage(sheet.canvas, 0, 0); g.restore();
}
