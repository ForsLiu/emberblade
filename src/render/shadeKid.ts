// 影子孩子 (BACKLOG 163, docs/ART.md 物件): the hero at half size, all night ink, two small cold cyan eyes, copying the hero's
// pose half a beat late; a star-white dot on its chest for each skill learned. It grows out of a puddle of ink and sinks
// back into one. And the thin star-white line round the hero's own shadow once a shard is in it.
import { clamp } from '../logic/util';
import { game, save, W } from '../logic/state';
import type { Hero, Mon } from '../logic/types';
import { drawHero } from './heroSprite';
import { g, px, ell, setTint } from './gfx';

const INK = '#181b38', INK_D = '#0b0d18', EDGE = '#4a92a8', CYAN = '#5fd0e0', CYAN_L = '#a8eef6', STAR = '#fff6d8';

export function drawShadeKid(e: Mon, sx: number, sy: number): void {
  const r = e.prop?.kid, S = W.D.props.shade; if (!r) return;
  const past: Hero | undefined = r.past[0]?.h ?? W.hero ?? undefined; if (!past) return;
  // how much of it stands out of the ink: growing at first, going down as it leaves or reaches the hero's shadow
  const up = r.phase === 'sink' ? 1 - clamp(r.pt / S.sink, 0, 1) : r.phase === 'run' ? clamp((S.run - r.pt) / (S.run * 0.3), 0, 1) : clamp(r.up / S.rise, 0, 1);
  const fy = sy + Math.round(e.z), pud = 5 + 6 * (1 - up); // the puddle stays on the floor
  ell(sx, fy, pud, pud * 0.3, INK_D);
  if (up < 1) { g.strokeStyle = EDGE; g.lineWidth = 1; g.beginPath(); g.ellipse(sx, fy, pud + 1, pud * 0.3 + 0.5, 0, 0, Math.PI * 2); g.stroke(); }
  if (up <= 0.02) return;
  if (up === 1) { const l = g.createRadialGradient(sx, sy - 10, 2, sx, sy - 10, 18); l.addColorStop(0, 'rgba(95,208,224,.4)'); l.addColorStop(1, 'rgba(95,208,224,0)'); g.fillStyle = l; g.fillRect(sx - 18, sy - 28, 36, 36); } // a breath of cold light behind it
  const h: Hero = { ...past, face: e.face, ...(r.phase === 'run' ? { state: 'run', anim: r.t, move: null, mkey: null } : {}) };
  const body = (dx: number, dy: number, c: string, over?: (hx: number, hy: number, cx: number, cy: number) => void): void => {
    g.save(); g.translate(sx + dx, sy + dy); g.scale(0.5, 0.5 * up); setTint(c); drawHero(h, 0, 0, over); setTint(null); g.restore();
  };
  body(-1, 0, EDGE); body(0, -1, EDGE); // a cold rim on the side away from the light, so the ink shows on a dark wall
  body(0, 0, INK, (hx, hy, cx, cy) => {
    setTint(null);
    px(hx + 1, hy + 2, 2, 4, CYAN); px(hx + 5, hy + 2, 2, 4, CYAN_L);
    for (let i = 0; i < r.learned; i++) px(cx - 8 + i * 6, cy + 2, 4, 4, STAR);
  });
}

/** The hero's shadow (its half-width `w`) at screen x, y: rimmed with a thin line of star white, a little brighter with every shard. */
export function drawShardRim(x: number, y: number, w: number): void {
  const n = save.flags.shards.length; if (!n || game.mode === 'title') return;
  g.globalAlpha = Math.min(1, 0.4 + 0.07 * n); g.strokeStyle = STAR; g.lineWidth = 1;
  g.beginPath(); g.ellipse(x, y, w + 2, Math.max(2.5, w * 0.3 + 1), 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
}
