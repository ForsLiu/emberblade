// 掉落演出 (BACKLOG 130, docs/ART.md 特效“史诗掉落”“神器掉落”): the pillars of light over a landed 史诗 or 神器.
// 史诗: 史诗金 #ffd23f, about 14 wide, from the floor to the top of the view and fading upward, the shadow of a four-pointed
// star near its top, and a slowly turning ring of star-gold dots round the piece on the floor. 神器: 神器粉 #ff7ab8, about 6
// wide, half the view's height. Both stand until the piece is picked up (logic/dropShow.ts).
import { VH } from '../logic/consts';
import { game } from '../logic/state';
import { g, px } from './gfx';

const EPIC_GOLD = '#ffd23f', STAR_GOLD = '#ffd36b', SET_PINK = '#ff7ab8';

function column(sx: number, sy: number, w: number, h: number, rgb: string, a0: number): void {
  const gr = g.createLinearGradient(0, sy, 0, sy - h);
  gr.addColorStop(0, `rgba(${rgb},${a0})`); gr.addColorStop(0.6, `rgba(${rgb},${a0 * 0.35})`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(Math.round(sx - w / 2), Math.round(sy - h), w, Math.round(h));
}

/** The pillar over piece of grade `tier` (3 神器, 4 史诗) lying at sx, sy (the floor), drawn under the piece itself. */
export function drawDropPillar(tier: number, sx: number, sy: number, seed: number): void {
  const t = game.atime, pulse = 0.85 + 0.15 * Math.sin(t * 4 + seed);
  if (tier === 4) {
    column(sx, sy, 14, sy, '255,210,63', 0.55 * pulse); column(sx, sy, 4, sy, '255,246,216', 0.5 * pulse); // a bright core
    // the four-pointed star's shadow near the top
    const top = 16, r = 5; g.globalAlpha = 0.45 * pulse; g.fillStyle = EPIC_GOLD;
    g.beginPath(); g.moveTo(sx, top - r * 1.6); g.lineTo(sx + r * 0.4, top - r * 0.4); g.lineTo(sx + r * 1.6, top); g.lineTo(sx + r * 0.4, top + r * 0.4);
    g.lineTo(sx, top + r * 1.6); g.lineTo(sx - r * 0.4, top + r * 0.4); g.lineTo(sx - r * 1.6, top); g.lineTo(sx - r * 0.4, top - r * 0.4); g.closePath(); g.fill();
    g.globalAlpha = 1;
    // the ring of star-gold dots turning slowly on the floor round it
    for (let i = 0; i < 8; i++) { const a = t * 0.9 + (i * Math.PI) / 4; g.globalAlpha = Math.sin(a) > 0 ? 0.9 : 0.5; px(sx + Math.cos(a) * 11 - 1, sy + Math.sin(a) * 4 - 1, 2, 2, STAR_GOLD); }
    g.globalAlpha = 1;
  } else if (tier === 3) {
    column(sx, sy, 6, VH / 2, '255,122,184', 0.5 * pulse); px(sx - 1, sy - 2, 2, 2, SET_PINK);
  }
}
