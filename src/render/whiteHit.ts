// How white an enemy just struck is drawn (BACKLOG 273): the first blow of a run of them all white, those less than `again` s after the
// one before only `deep` of it, or a crowd under 流光连斩 or 轮斩 is one white patch with the sword lost in it. Looks only: when the
// white begins and ends is the fight's (`flash`, logic/combat.ts) and stays as it is. The numbers: data/view.json `white`.
import { VH, VW } from '../logic/consts';
import { game, W } from '../logic/state';
import type { Actor } from '../logic/types';
import { drawTo, frameCtx, g } from './gfx';

/** White while `flash` is over this (s left). */
export const WHITE = 0.06;
/** Of each struck: what was left of its white when last drawn, when that was, when the last blow came, how deep this white is. */
const seen = new WeakMap<object, { left: number; asked: number; at: number; k: number }>();
/** 0: not white; 1: all white; between: so much white over it as it is. Asked once a drawn frame; a frame drawn twice is the same twice. */
export function whiteOf(e: Actor): number {
  const now = game.atime, s = seen.get(e) ?? { left: 0, asked: now, at: -Infinity, k: 1 }, V = W.D.view.white;
  if (Math.abs(now - s.asked) > V.again) s.left = 0; // out of the picture meanwhile: that white is long over
  if (e.flash > s.left + 1e-6) { const gap = now - s.at; s.k = gap >= 0 && gap < V.again ? V.deep : 1; s.at = now; }
  s.left = e.flash; s.asked = now; seen.set(e, s); return e.flash > WHITE ? s.k : 0;
}

const sheet = frameCtx(Object.assign(document.createElement('canvas'), { width: VW, height: VH }), false);
/** Lays what `paint` draws (all white, a boss's weak spot in its own gold) over the picture as one piece, `k` solid: one made of many blocks is no whiter where they overlap. */
export function washed(k: number, paint: () => void): void {
  sheet.setTransform(1, 0, 0, 1, 0, 0); sheet.globalAlpha = 1; sheet.clearRect(0, 0, VW, VH); sheet.setTransform(g.getTransform()); drawTo(sheet, paint);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = k; g.drawImage(sheet.canvas, 0, 0); g.restore();
}
