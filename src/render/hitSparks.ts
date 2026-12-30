// The spark a light blow leaves on a boss (BACKLOG 306, docs/ART.md 首领受击的反馈): four points, about 7 px, a dark edge, the branch's colour. Which there are: render/lightHits.ts.
import { game, W } from '../logic/state';
import { flush, rect } from './batch';
import { g } from './gfx';
import { sparksNow } from './lightHits';

const INK = '#0b0d18', STAR = '#fff6d8';
/** Over the body, under the outline and the weak spot (those are laid down again at the end: render/clearView.ts). */
export function drawHitSparks(cam: number): void {
  const l = sparksNow(); if (!l.length) return; const K = W.D.view.spark, r = Math.floor(K.size / 2);
  for (const q of l) {
    const x = Math.round(q.m.x - cam + q.u * q.m.w * 0.6), y = Math.round(q.m.y - q.m.z - q.m.h * (0.35 + 0.4 * q.v)), k = (game.atime - q.at) / K.life < 0.5 ? r : r - 1;
    for (const [o, c] of [[1, INK], [0, q.col]] as const) { rect(c, x - k - o, y - o, 2 * k + 1 + 2 * o, 1 + 2 * o); rect(c, x - o, y - k - o, 1 + 2 * o, 2 * k + 1 + 2 * o); } rect(STAR, x - 1, y, 3, 1); rect(STAR, x, y - 1, 1, 3);
  }
  flush(g);
}
