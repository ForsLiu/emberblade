// 掉落演出 (BACKLOG 130, docs/ART.md 特效“史诗掉落”“神器掉落”): the pillars of light over a landed 史诗 or 神器.
// 史诗: 史诗金 #ffd23f, 24 wide with a 4 px star-white core (M5.5), from the floor to the top of the view and fading upward,
// the shadow of a 9 px four-pointed star near its top, and a slowly turning ring of star-gold dots round the piece on the
// floor; as it lands a 史诗金 ring spreads on the floor (radius 30 over 0.3 real s). 神器: 神器粉 #ff7ab8, 4 wide, a third
// of the view's height, no star. Sizes: data/view.json `pillar`, `epicRing`. Both stand until the piece is picked up.
import { VH } from '../logic/consts';
import { clamp } from '../logic/util';
import { game, W } from '../logic/state';
import { epicEdges, epicRings, pillarSize, ringK } from '../logic/dropShow';
import { g, px } from './gfx';
import { cx, S, view } from './screen';

const EPIC_GOLD = '#ffd23f', STAR_GOLD = '#ffd36b', SET_PINK = '#ff7ab8';

function column(sx: number, sy: number, w: number, h: number, rgb: string, a0: number): void {
  const gr = g.createLinearGradient(0, sy, 0, sy - h);
  gr.addColorStop(0, `rgba(${rgb},${a0})`); gr.addColorStop(0.6, `rgba(${rgb},${a0 * 0.35})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(Math.round(sx - w / 2), Math.round(sy - h), w, Math.round(h));
}

/** The pillar over piece of grade `tier` (3 神器, 4 史诗) lying at sx, sy (the floor), drawn under the piece itself. */
export function drawDropPillar(tier: number, sx: number, sy: number, seed: number): void {
  const t = game.atime, pulse = 0.85 + 0.15 * Math.sin(t * 4 + seed);
  const P = pillarSize(tier);
  if (tier === 4) {
    // it shoots up as a fallen boss's white flash dies away, never both at once (BACKLOG 227); the piece itself lies there already
    const up = 1 - clamp(game.flashT / W.D.view.pillarWait, 0, 1); if (up <= 0) return;
    if (up < 1) { column(sx, sy, P.w, sy * up, '255,210,63', 0.7 * pulse); column(sx, sy, P.core, sy * up, '255,246,216', 0.75 * pulse); return; }
    column(sx, sy, P.w, sy, '255,210,63', 0.7 * pulse); column(sx, sy, P.core, sy, '255,246,216', 0.75 * pulse); // the star-white core
    // the four-pointed star's shadow near the top (`star` px from point to point / 2)
    const r = P.star / 1.6, top = 6 + P.star; g.globalAlpha = 0.6 * pulse; g.fillStyle = EPIC_GOLD;
    g.beginPath(); g.moveTo(sx, top - r * 1.6); g.lineTo(sx + r * 0.4, top - r * 0.4); g.lineTo(sx + r * 1.6, top); g.lineTo(sx + r * 0.4, top + r * 0.4);
    g.lineTo(sx, top + r * 1.6); g.lineTo(sx - r * 0.4, top + r * 0.4); g.lineTo(sx - r * 1.6, top); g.lineTo(sx - r * 0.4, top - r * 0.4); g.closePath(); g.fill();
    g.globalAlpha = 1;
    // the ring of star-gold dots turning slowly on the floor round it
    for (let i = 0; i < 8; i++) { const a = t * 0.9 + (i * Math.PI) / 4; g.globalAlpha = Math.sin(a) > 0 ? 0.9 : 0.5; px(sx + Math.cos(a) * 11 - 1, sy + Math.sin(a) * 4 - 1, 2, 2, STAR_GOLD); }
    g.globalAlpha = 1;
  } else if (tier === 3) {
    column(sx, sy, P.w, VH * P.h, '255,122,184', 0.5 * pulse); px(sx - 1, sy - 2, 2, 2, SET_PINK);
  }
}

/** The 史诗金 rings spreading on the floor where a 史诗 just landed (camera `cam`), fading as they grow. */
export function drawEpicRings(cam: number): void {
  const R = W.D.view.epicRing, lw = g.lineWidth;
  for (const q of epicRings()) {
    const k = ringK(q), r = 4 + (R.r - 4) * k;
    g.globalAlpha = 0.85 * (1 - k); g.strokeStyle = EPIC_GOLD; g.lineWidth = 2;
    g.beginPath(); g.ellipse(Math.round(q.x - cam), Math.round(q.y), r, r * 0.36, 0, 0, Math.PI * 2); g.stroke();
  }
  g.globalAlpha = 1; g.lineWidth = lw;
}

/** Tests: the edges lit in the last frame (`__game.epicEdges`). */
export const epicEdgeInfo = { sides: [] as (-1 | 1)[] };
/**
 * A 史诗 lying off the view (BACKLOG 160): a 史诗金 light up that edge, fading inward, a four-pointed star in it and a small
 * arrow pointing out, half way up (clear of the touch joystick and of the 井灯's line). On the screen canvas, logical px; `cam` is the world camera of this frame.
 */
export function drawEpicEdges(cam: number): void {
  const edges = epicEdges(cam + view.x0, view.w), pulse = 0.8 + 0.2 * Math.sin(game.atime * 5), W0 = 10;
  epicEdgeInfo.sides = edges.map((e) => e.side);
  for (const e of edges) {
    const x = e.side < 0 ? 0 : view.w, dir = -e.side, y0 = Math.max(view.top, 64), y1 = view.top + e.y; // dir: into the view; from under the hero's panel to the floor
    const gr = cx.createLinearGradient(x * S, 0, (x + dir * W0) * S, 0);
    gr.addColorStop(0, `rgba(255,210,63,${0.85 * pulse})`); gr.addColorStop(1, 'rgba(255,210,63,0)');
    cx.fillStyle = gr; cx.fillRect(Math.min(x, x + dir * W0) * S, y0 * S, W0 * S, (y1 - y0) * S);
    const poly = (p: readonly (readonly [number, number])[]): void => {
      cx.beginPath(); p.forEach(([a, b], i) => (i ? cx.lineTo(a * S, b * S) : cx.moveTo(a * S, b * S))); cx.closePath();
      cx.lineJoin = 'round'; cx.lineWidth = Math.max(2, S * 0.8); cx.strokeStyle = 'rgba(8,5,12,.92)'; cx.stroke(); cx.fillStyle = EPIC_GOLD; cx.fill();
    };
    const sx = x + dir * 9, sy = view.top + 98, r = 5.5, q = 1.6;
    poly([[sx, sy - r], [sx + q, sy - q], [sx + r, sy], [sx + q, sy + q], [sx, sy + r], [sx - q, sy + q], [sx - r, sy], [sx - q, sy - q]]);
    const tip = x + dir * 3, ay = view.top + 113; poly([[tip, ay], [tip + dir * 9, ay - 6], [tip + dir * 9, ay + 6]]);
  }
}
